// Railway infrastructure as code (docs.railway.com/infrastructure-as-code): the one service of this
// app, its data volume and its settings. `railway config plan` previews a change, the
// railway-config workflow applies it on merge. Code deploys come from the deploy workflow
// (`railway up`), the data from deploy/railway-data.sh.
import { defineRailway, preserve, project, service, volume } from "railway/iac";

const REGION = "europe-west4"; // Amsterdam, near the coaches

export default defineRailway(() => {
  const data = volume("roundbook-data", { region: REGION, sizeMB: 1024 });
  const app = service("roundbook", {
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    replicas: { [REGION]: 1 }, // one process: the answer cache and the rate limit are per replica
    healthcheck: "/api/health",
    healthcheckTimeout: 300, // a first deploy waits for the data upload
    deploy: {
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 3,
      sleepApplication: false, // no cold start for coaches and judges
      limitOverride: { containers: { cpu: 1, memoryBytes: 1024 ** 3 } }, // uses about 170 MiB
    },
    volumeMounts: { "/data": data },
    env: { VAL_SCOUT_PASSWORD: preserve() }, // set in the dashboard, never in git
  });
  return project("roundbook", { resources: [data, app] });
});
