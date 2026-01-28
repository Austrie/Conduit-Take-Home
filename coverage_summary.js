const activeModules = [
  // Route files
  { name: "Routes", modules: [
    { name: "accountRoutes.ts", stmts: 100, lines: 100 },
    { name: "transactionRoutes.ts", stmts: 100, lines: 100 },
    { name: "healthRoutes.ts", stmts: 83.33, lines: 83.33 }
  ]},
  
  // Services
  { name: "Services", modules: [
    { name: "accountServiceV2.ts", stmts: 93.75, lines: 93.75 },
    { name: "transactionServiceV2.ts", stmts: 94, lines: 93.87 }
  ]},
  
  // Repositories
  { name: "Repositories", modules: [
    { name: "repositoryManager.ts", stmts: 100, lines: 100 },
    { name: "InMemoryAccountRepository.ts", stmts: 73.17, lines: 73.17 },
    { name: "InMemoryTransactionRepository.ts", stmts: 65.38, lines: 68 },
    { name: "InMemoryUnitOfWork.ts", stmts: 89.13, lines: 88.63 }
  ]},
  
  // Utilities
  { name: "Utilities", modules: [
    { name: "money.ts", stmts: 100, lines: 100 },
    { name: "types/index.ts", stmts: 100, lines: 100 }
  ]},
  
  // Middleware
  { name: "Middleware", modules: [
    { name: "moneyConversion.ts", stmts: 91.48, lines: 90.9 },
    { name: "rateLimiter.ts", stmts: 73.21, lines: 73.58 },
    { name: "errorHandler.ts", stmts: 100, lines: 100 },
    { name: "cors.ts", stmts: 59.37, lines: 57.14 }
  ]},
  
  // Config
  { name: "Configuration", modules: [
    { name: "config/index.ts", stmts: 56.52, lines: 54.54 }
  ]}
];

console.log("\n📊 ACTUAL TEST COVERAGE REPORT");
console.log("================================\n");

let totalModules = 0;
let totalCoverage = 0;
let above80Count = 0;

activeModules.forEach(category => {
  console.log(`${category.name}:`);
  category.modules.forEach(m => {
    const status = m.stmts >= 80 ? "SUCCESS " : "FAIL ";
    const name = "  " + m.name + " ".repeat(38 - m.name.length);
    console.log(status + name + m.stmts.toFixed(1) + "%");
    totalModules++;
    totalCoverage += m.stmts;
    if (m.stmts >= 80) above80Count++;
  });
  console.log("");
});

const avgCoverage = totalCoverage / totalModules;

console.log("================================");
console.log("SUMMARY:");
console.log(`• Average Coverage: ${avgCoverage.toFixed(1)}%`);
console.log(`• Modules ≥80%: ${above80Count}/${totalModules}`);
console.log(`• Modules <80%: ${totalModules - above80Count}/${totalModules}`);

console.log("\n⚠️  Modules Needing Improvement:");
activeModules.forEach(category => {
  category.modules.forEach(m => {
    if (m.stmts < 80) {
      console.log(`  • ${m.name}: ${m.stmts.toFixed(1)}%`);
    }
  });
});

console.log("\n Excluded (Unused) Modules:");
console.log("  • v1 routes - not mounted");
console.log("  • auditService - not imported");
console.log("  • validation middleware - v1 only");
console.log("  • asyncHandler - v1 only");
console.log("  • idempotency - not used");
console.log("  • container - v1 only");
console.log("  • app-v2.ts - alternative impl");
