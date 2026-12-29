// Railway infrastructure as code (docs.railway.com/infrastructure-as-code): the one service of this
// app, its data volume and its settings. `railway config plan` previews a change,
// `railway config apply` applies it. All by hand, no CI: code deploys with `railway up`, the data
// with deploy/railway-data.sh.
import { defineRailway, preserve, project, service, volume } from "railway/iac";

const REGION = "europe-west4"; // Amsterdam, near the coaches

export default defineRailway(() => {
  const data = volume("vantage-data", { region: REGION, sizeMB: 4096 }); // an upload keeps the old database beside the new one; billed by use
  const app = service("vantage", {
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    replicas: { [REGION]: 1 }, // one process: the answer cache and the rate limit are per replica
    healthcheck: "/api/health",
    healthcheckTimeout: 300, // passes without data too: deploy/start.sh
    deploy: {
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 3,
      sleepApplication: false, // no cold start for coaches and judges
      limitOverride: { containers: { cpu: 1, memoryBytes: 1024 ** 3 } }, // under 700 MiB with the pages of every team open
    },
    volumeMounts: { "/data": data },
    env: { VAL_SCOUT_PASSWORD: preserve() }, // optional: set in the dashboard, never in git
  });
  return project("vantage", { resources: [data, app] });
});
