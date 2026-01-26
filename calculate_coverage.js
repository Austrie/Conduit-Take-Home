const activeModules = [
  { name: "accountRoutes.ts", stmts: 100 },
  { name: "transactionRoutes.ts", stmts: 100 },
  { name: "healthRoutes.ts", stmts: 83.33 },
  { name: "accountServiceV2.ts", stmts: 93.75 },
  { name: "transactionServiceV2.ts", stmts: 94 },
  { name: "repositoryManager.ts", stmts: 100 },
  { name: "InMemoryAccountRepository.ts", stmts: 73.17 },
  { name: "InMemoryTransactionRepository.ts", stmts: 65.38 },
  { name: "InMemoryUnitOfWork.ts", stmts: 89.13 },
  { name: "money.ts", stmts: 100 },
  { name: "moneyConversion.ts", stmts: 91.48 },
  { name: "rateLimiter.ts", stmts: 73.21 },
  { name: "errorHandler.ts", stmts: 100 },
  { name: "cors.ts", stmts: 59.37 },
  { name: "config/index.ts", stmts: 56.52 },
  { name: "types/index.ts", stmts: 100 }
];

const totalCoverage = activeModules.reduce((sum, m) => sum + m.stmts, 0) / activeModules.length;
console.log("\nActive Modules Coverage Report");
console.log("===============================");
activeModules.forEach(m => {
  const status = m.stmts >= 80 ? "✓" : "✗";
  const name = m.name + " ".repeat(35 - m.name.length);
  console.log(status + " " + name + " " + m.stmts.toFixed(2) + "%");
});
console.log("===============================");
console.log("\nAverage Coverage: " + totalCoverage.toFixed(2) + "%");

const wellCovered = activeModules.filter(m => m.stmts >= 80).length;
console.log("Modules with 80%+ coverage: " + wellCovered + "/" + activeModules.length);
console.log("\nExcluding unused modules:");
console.log("- v1 routes (not mounted in app.ts)");
console.log("- app-v2.ts (alternative implementation)");
console.log("- auditService.ts (not imported)");
console.log("- validation.ts (only used by v1 routes)");
console.log("- asyncHandler.ts (only used by v1 routes)");
console.log("- container/index.ts (only used by v1 routes)");
console.log("- idempotency.ts (not actively used)");
console.log("- persistentIdempotencyStore.ts (not used)");
console.log("- requestTracking.ts (not used)");
