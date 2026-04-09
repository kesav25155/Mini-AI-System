
CASES = [
    {
        "id": "case_001",
        "title": "Full Table Scan – No Filter",
        "query": "SELECT * FROM policy_data",
        "execution_time_sec": 2469,
        "execution_time_label": "very high",
        "frequency": "low",
        "category": "full_table_scan",
        "tags": ["no_filter", "large_table", "sequential_scan"],
        "context": {
            "table": "policy_data",
            "row_count": 12000000,
            "indexes": [],
            "notes": "Retrieves all 12M rows without any WHERE clause, ORDER BY, or LIMIT. "
                     "Database performs a sequential scan across all data pages."
        },
        "problem": "Full table scan on a 12-million row table",
        "root_cause": "No WHERE clause, ORDER BY, or LIMIT applied. "
                      "The optimizer has no choice but to read every page on disk.",
        "suggestion": "Add a selective WHERE clause (e.g., status='ACTIVE'). "
                      "Add a covering index on frequently queried columns. "
                      "Use pagination (LIMIT / OFFSET or keyset pagination). "
                      "Consider partitioning the table by date or state.",
        "confidence": "high",
        "system_design_insight": "For a PAS platform, policy tables grow continuously. "
                                 "Implement time-based partitioning and always require "
                                 "at least one indexed predicate in API queries.",
        "is_anomaly": False
    },
    {
        "id": "case_002",
        "title": "JSON Field Filtering – Missing Index",
        "query": "SELECT * FROM policy_data WHERE JSON_EXTRACT(data, '$.policy.state') = 'CA'",
        "execution_time_sec": 25,
        "execution_time_label": "high",
        "frequency": "medium",
        "category": "json_filtering",
        "tags": ["json_extract", "no_index", "function_on_column"],
        "context": {
            "table": "policy_data",
            "row_count": 5000000,
            "indexes": ["policy_id"],
            "notes": "JSON_EXTRACT prevents the optimizer from using any B-tree index. "
                     "Every row must be deserialized and evaluated."
        },
        "problem": "JSON field extraction used in WHERE clause without a functional index",
        "root_cause": "JSON_EXTRACT() wraps the column, so MySQL/Postgres cannot use "
                      "a standard B-tree index. This forces a full-table function evaluation.",
        "suggestion": "Create a generated/computed column: "
                      "ALTER TABLE policy_data ADD COLUMN state VARCHAR(2) "
                      "GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data,'$.policy.state'))) STORED; "
                      "Then index it: CREATE INDEX idx_policy_state ON policy_data(state). "
                      "Alternatively, extract state into a dedicated column at write time.",
        "confidence": "high",
        "system_design_insight": "Avoid storing frequently-filtered fields only inside JSON blobs. "
                                 "Use a hybrid schema: scalar columns for query predicates, "
                                 "JSON only for flexible attribute storage.",
        "is_anomaly": False
    },
    {
        "id": "case_003",
        "title": "Complex Join with JSON Processing",
        "query": (
            "SELECT p.policy_id, c.claim_amount, JSON_TABLE(p.data, '$.riders[*]' "
            "COLUMNS(rider_type VARCHAR(50) PATH '$.type')) AS riders "
            "FROM policy_data p "
            "JOIN claims_data c ON p.policy_id = c.policy_id "
            "WHERE p.status = 'ACTIVE'"
        ),
        "execution_time_sec": 38,
        "execution_time_label": "medium-high",
        "frequency": "medium",
        "category": "complex_join",
        "tags": ["join", "json_table", "nested_data", "temp_table"],
        "context": {
            "tables": ["policy_data", "claims_data"],
            "row_count": {"policy_data": 5000000, "claims_data": 2000000},
            "indexes": ["policy_id on both tables"],
            "notes": "JSON_TABLE generates virtual rows, creating an implicit "
                     "derived table that cannot be indexed."
        },
        "problem": "Multi-table join combined with JSON_TABLE expansion causing large intermediate result sets",
        "root_cause": "JSON_TABLE materializes a virtual derived table at runtime. "
                      "Combined with a large JOIN on non-selective conditions, "
                      "this creates a massive intermediate working set.",
        "suggestion": "Pre-expand rider data into a normalized riders table at write time. "
                      "Ensure the JOIN uses indexed columns (policy_id). "
                      "Add WHERE p.status = 'ACTIVE' index. "
                      "Use CTEs to filter before joining: WITH active AS (SELECT ... WHERE status='ACTIVE') ...",
        "confidence": "high",
        "system_design_insight": "Normalize repeated nested arrays (like riders) into child tables "
                                 "at ingest time. Never process JSON arrays in the hot path of a JOIN.",
        "is_anomaly": False
    },
    {
        "id": "case_004",
        "title": "High-Frequency Config Lookup",
        "query": "SELECT * FROM config_table WHERE key = ?",
        "execution_time_sec": 0.002,
        "execution_time_label": "very low",
        "frequency": "very high",
        "category": "high_frequency_query",
        "tags": ["cache_candidate", "high_throughput", "db_pressure"],
        "context": {
            "table": "config_table",
            "row_count": 500,
            "indexes": ["key (PRIMARY)"],
            "call_rate_per_min": 50000,
            "notes": "Individual query is fast, but 50k calls/min creates connection pool saturation "
                     "and excessive round-trips."
        },
        "problem": "Individually fast query executed at extremely high frequency causing database pressure",
        "root_cause": "The application fetches configuration values from the database on every request "
                      "instead of caching them. At 50k calls/min, this saturates the connection pool "
                      "and adds network latency for every API call.",
        "suggestion": "Implement an in-memory application cache (Redis or local LRU cache) "
                      "with a TTL of 60–300 seconds. "
                      "Cache invalidation: publish a cache-bust event when config changes. "
                      "This can reduce DB calls by 99.9%.",
        "confidence": "very high",
        "system_design_insight": "Static or slowly-changing reference data (config, lookup tables) "
                                 "should NEVER be read from the database on every request. "
                                 "Use a read-through cache with appropriate TTL.",
        "is_anomaly": False
    },
    {
        "id": "case_005",
        "title": "Nested Subquery in WHERE Clause",
        "query": (
            "SELECT * FROM claims_data "
            "WHERE policy_id IN ("
            "  SELECT policy_id FROM policy_data "
            "  WHERE premium_amount > 1000 AND status = 'ACTIVE'"
            ")"
        ),
        "execution_time_sec": 18,
        "execution_time_label": "high",
        "frequency": "low",
        "category": "nested_subquery",
        "tags": ["subquery", "in_clause", "correlated"],
        "context": {
            "table": "claims_data",
            "row_count": 2000000,
            "indexes": ["claim_id", "policy_id"],
            "notes": "IN (subquery) can prevent the optimizer from choosing an efficient "
                     "hash join or merge join strategy in some engines."
        },
        "problem": "Uncorrelated subquery inside IN() forcing repeated inner evaluation",
        "root_cause": "Some query planners re-evaluate the subquery for each outer row. "
                      "Even when materialized, large IN-lists cause lookup overhead. "
                      "Missing composite index on (status, premium_amount) forces a scan.",
        "suggestion": "Rewrite as an explicit JOIN: "
                      "SELECT c.* FROM claims_data c "
                      "JOIN policy_data p ON c.policy_id = p.policy_id "
                      "WHERE p.premium_amount > 1000 AND p.status = 'ACTIVE'. "
                      "Add composite index on policy_data(status, premium_amount). "
                      "Use EXISTS instead of IN for large subquery results.",
        "confidence": "high",
        "system_design_insight": "Prefer explicit JOINs over IN(subquery) for large datasets. "
                                 "Always add composite indexes that match query predicates.",
        "is_anomaly": False
    },
    {
        "id": "case_006",
        "title": "Aggregation with Multi-Table Join",
        "query": (
            "SELECT p.state, COUNT(c.claim_id) AS claim_count, SUM(c.claim_amount) AS total_amount "
            "FROM policy_data p "
            "JOIN claims_data c ON p.policy_id = c.policy_id "
            "GROUP BY p.state"
        ),
        "execution_time_sec": 45,
        "execution_time_label": "high",
        "frequency": "low",
        "category": "aggregation_query",
        "tags": ["count", "sum", "group_by", "full_join_scan"],
        "context": {
            "tables": ["policy_data", "claims_data"],
            "row_count": {"policy_data": 5000000, "claims_data": 2000000},
            "notes": "Aggregation requires reading all matched rows before computing, "
                     "no early termination possible."
        },
        "problem": "Full join scan for aggregation with no pre-aggregated summary table",
        "root_cause": "Computing COUNT/SUM across a full multi-million-row JOIN requires "
                      "reading and hashing all rows. No materialized view or summary table exists.",
        "suggestion": "Create a pre-aggregated summary table refreshed on a schedule: "
                      "CREATE TABLE state_claim_summary (state, claim_count, total_amount, refreshed_at). "
                      "Use incremental aggregation with change-data-capture (CDC). "
                      "Add index on policy_data(state) to speed the GROUP BY.",
        "confidence": "high",
        "system_design_insight": "Analytics queries should not run against OLTP tables at full scale. "
                                 "Use a read replica, materialized views, or a dedicated reporting DB.",
        "is_anomaly": False
    },
    {
        "id": "case_007",
        "title": "Large Logging Table Query",
        "query": "SELECT * FROM audit_log WHERE created_at > '2024-01-01' ORDER BY created_at DESC",
        "execution_time_sec": 120,
        "execution_time_label": "very high",
        "frequency": "medium",
        "category": "logging_query",
        "tags": ["audit_log", "large_table", "ordering", "no_limit"],
        "context": {
            "table": "audit_log",
            "row_count": 80000000,
            "indexes": ["created_at"],
            "notes": "Even with an index on created_at, returning all rows since 2024-01-01 "
                     "produces a huge result set that exhausts memory and network bandwidth."
        },
        "problem": "Querying an 80-million-row audit log without LIMIT or time-windowing",
        "root_cause": "The query selects all rows since the beginning of 2024 (potentially tens of millions). "
                      "Even with a date index, the result set is too large to stream efficiently. "
                      "ORDER BY requires a full sort if the result exceeds sort buffer.",
        "suggestion": "Always paginate audit log queries (LIMIT 100 OFFSET ?). "
                      "Use keyset pagination: WHERE created_at < :last_seen ORDER BY created_at DESC LIMIT 100. "
                      "Archive logs older than 90 days to cold storage (S3 + Athena). "
                      "Implement log partitioning by month.",
        "confidence": "high",
        "system_design_insight": "Logging tables are append-only and grow unboundedly. "
                                 "Partition by time, enforce retention policies, and always paginate queries.",
        "is_anomaly": False
    },
    {
        "id": "case_008",
        "title": "Knowledge Base / Config-Driven System Query",
        "query": "SELECT * FROM knowledge_base WHERE category = ? AND active = 1",
        "execution_time_sec": 0.8,
        "execution_time_label": "low",
        "frequency": "high",
        "category": "knowledge_base_query",
        "tags": ["config_driven", "rag_candidate", "semantic_search"],
        "context": {
            "table": "knowledge_base",
            "row_count": 10000,
            "indexes": ["category", "active"],
            "notes": "Exact-match retrieval works, but users often ask semantically similar questions "
                     "that don't match the stored category strings exactly."
        },
        "problem": "Exact-match category lookup misses semantically similar queries",
        "root_cause": "SQL LIKE or = operators cannot capture semantic similarity. "
                      "Users querying 'premium calculation' won't match 'pricing rules' category.",
        "suggestion": "Introduce a vector embedding layer (e.g., pgvector or Pinecone) "
                      "to enable semantic similarity search. "
                      "Generate embeddings for knowledge_base entries at write time. "
                      "At query time, embed the user query and retrieve top-K nearest neighbors "
                      "using cosine similarity (this is the RAG pattern).",
        "confidence": "high",
        "system_design_insight": "For a PAS AI assistant, exact-match retrieval is insufficient. "
                                 "RAG with vector embeddings enables natural language understanding "
                                 "over policy configuration knowledge.",
        "is_anomaly": False
    },
    {
        "id": "case_009",
        "title": "Bulk Update Query Performance",
        "query": "UPDATE policy_data SET status = 'EXPIRED' WHERE expiry_date < NOW()",
        "execution_time_sec": 310,
        "execution_time_label": "very high",
        "frequency": "low",
        "category": "update_query",
        "tags": ["bulk_update", "lock_contention", "no_batch", "undo_log"],
        "context": {
            "table": "policy_data",
            "row_count_affected": 500000,
            "indexes": ["expiry_date"],
            "notes": "A single UPDATE affecting 500k rows holds a table-level intent lock, "
                     "generates 500k undo log entries, and blocks concurrent reads."
        },
        "problem": "Single bulk UPDATE on 500k rows causing lock contention and undo log bloat",
        "root_cause": "A monolithic UPDATE statement locks all 500k rows simultaneously, "
                      "filling the undo log and blocking concurrent transactions. "
                      "InnoDB must maintain old versions of all rows for MVCC.",
        "suggestion": "Batch the update: process 1000 rows at a time in a loop with a short sleep. "
                      "Example: UPDATE policy_data SET status='EXPIRED' "
                      "WHERE expiry_date < NOW() LIMIT 1000. "
                      "Use a background job (cron/queue) to run batches during off-peak hours. "
                      "Add index on expiry_date if not present.",
        "confidence": "very high",
        "system_design_insight": "Large bulk operations should always be broken into micro-batches. "
                                 "Use an event-driven or queue-based approach for status transitions "
                                 "at scale (e.g., Kafka → batch processor).",
        "is_anomaly": False
    },
    {
        "id": "case_010",
        "title": "Latency Anomaly – Sudden Spike",
        "query": "SELECT policy_id, premium_amount, state FROM policy_data WHERE status = 'ACTIVE'",
        "execution_time_sec": 50,
        "execution_time_label": "anomaly",
        "frequency": "high",
        "category": "anomaly",
        "tags": ["latency_spike", "anomaly", "lock_wait", "stats_stale"],
        "baseline_latency_sec": 1.0,
        "spike_latency_sec": 50.0,
        "spike_factor": 50,
        "context": {
            "table": "policy_data",
            "row_count": 5000000,
            "indexes": ["status"],
            "notes": "Query was running at 1 second consistently. "
                     "At 14:32 UTC it spiked to 50 seconds. "
                     "No schema change, no deployment. "
                     "Coincides with a batch job running in parallel."
        },
        "problem": "Sudden 50x latency spike on a previously healthy query",
        "root_cause": "Most likely causes: (1) A concurrent batch job holding row locks blocking reads. "
                      "(2) Table statistics became stale after a large write, causing the optimizer "
                      "to pick a bad execution plan. "
                      "(3) Buffer pool eviction by the batch job causing disk I/O. "
                      "(4) Connection pool exhaustion.",
        "suggestion": "Immediate: run SHOW PROCESSLIST and SHOW ENGINE INNODB STATUS to check lock waits. "
                      "Run ANALYZE TABLE policy_data to refresh statistics. "
                      "Isolate batch jobs to a read-replica or off-peak window. "
                      "Set query timeout (MAX_EXECUTION_TIME) to prevent runaway queries. "
                      "Add monitoring: alert when P99 latency exceeds 3× baseline.",
        "confidence": "high",
        "system_design_insight": "Anomaly detection should monitor P50/P95/P99 latency per query signature. "
                                 "Automated runbook: detect spike → collect diagnostics → notify on-call → "
                                 "optionally kill long-running queries.",
        "is_anomaly": True
    }
]
