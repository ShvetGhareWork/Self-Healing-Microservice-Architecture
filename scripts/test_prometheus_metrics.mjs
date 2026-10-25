// Phase 1 Verification: Test PromQL metrics extraction across all services
const PROMETHEUS_URL = 'http://127.0.0.1:9090';

const QUERIES = {
  cpu: 'system_cpu_usage * 100',
  process_cpu: 'process_cpu_usage * 100',
  memory_pct: '(sum(jvm_memory_used_bytes{area="heap"}) by (instance) / sum(jvm_memory_max_bytes{area="heap"}) by (instance)) * 100',
  request_rate: 'sum(rate(http_server_requests_seconds_count[1m])) by (instance)',
  latency_ms: '(sum(rate(http_server_requests_seconds_sum[1m])) by (instance) / sum(rate(http_server_requests_seconds_count[1m])) by (instance)) * 1000',
  error_rate: '(sum(rate(http_server_requests_seconds_count{status=~"5.."}[1m])) by (instance) / sum(rate(http_server_requests_seconds_count[1m])) by (instance)) * 100'
};

async function checkMetrics() {
  console.log("=== PROMETHEUS LIVE METRIC VERIFICATION ===");
  for (const [key, q] of Object.entries(QUERIES)) {
    try {
      const url = `${PROMETHEUS_URL}/api/v1/query?query=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      const json = await res.json();
      console.log(`\nQuery [${key}]: ${q}`);
      if (json.data && json.data.result && json.data.result.length > 0) {
        json.data.result.slice(0, 5).forEach(r => {
          const inst = r.metric.instance || 'all';
          const val = Number(r.value[1]).toFixed(3);
          console.log(`  - ${inst}: ${val}`);
        });
      } else {
        console.log(`  - No active data points (idle or zero traffic)`);
      }
    } catch (err) {
      console.error(`  - Failed to query [${key}]:`, err.message);
    }
  }
}

checkMetrics();
