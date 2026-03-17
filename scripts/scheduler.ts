import cron from "node-cron";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

console.log(" FlowCare Background Scheduler Started");
console.log(`Started at: ${new Date().toISOString()}`);

cron.schedule("0 0 * * *", async () => {
  console.log("\nRunning scheduled cleanup job...");
  
  try {
    const { stdout, stderr } = await execAsync("npx tsx scripts/cleanup.ts");
    
    if (stdout) {
      console.log("Cleanup output:", stdout);
    }
    
    if (stderr) {
      console.error("Cleanup warnings:", stderr);
    }
    
    console.log("Scheduled cleanup completed successfully");
  } catch (error) {
    console.error("Scheduled cleanup failed:", error);
  }
});

console.log("   Cleanup job scheduled: Every day at midnight (00:00)");
console.log("   To run cleanup manually: npm run cleanup");
console.log("   Press ctrl+C to stop the scheduler\n");


process.on("SIGINT", () => {
  console.log("\n Shutting down scheduler...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n Shutting down scheduler...");
  process.exit(0);
});