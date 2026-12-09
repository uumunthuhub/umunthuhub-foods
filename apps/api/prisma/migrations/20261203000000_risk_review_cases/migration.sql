CREATE TABLE "PromotionAttempt" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "promotionId" TEXT,
    "codeHash" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PromotionAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PromotionAttempt_tenantId_customerId_createdAt_idx"
    ON "PromotionAttempt"("tenantId", "customerId", "createdAt");
CREATE INDEX "PromotionAttempt_tenantId_outcome_createdAt_idx"
    ON "PromotionAttempt"("tenantId", "outcome", "createdAt");
CREATE INDEX "PromotionAttempt_tenantId_createdAt_outcome_idx"
    ON "PromotionAttempt"("tenantId", "createdAt", "outcome");
CREATE INDEX "Order_tenantId_createdAt_customerId_idx"
    ON "Order"("tenantId", "createdAt", "customerId");
CREATE INDEX "Refund_tenantId_createdAt_idx"
    ON "Refund"("tenantId", "createdAt");

CREATE TABLE "RiskCase" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "customerId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "signal" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "severity" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "summary" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "reviewerId" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "appealReason" TEXT,
    "appealStatus" TEXT NOT NULL DEFAULT 'none',
    "appealResponse" TEXT,
    "appealedAt" TIMESTAMP(3),
    "appealResolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RiskCase_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RiskCase_dedupeKey_key" ON "RiskCase"("dedupeKey");
CREATE INDEX "RiskCase_tenantId_status_createdAt_idx"
    ON "RiskCase"("tenantId", "status", "createdAt");
CREATE INDEX "RiskCase_tenantId_customerId_createdAt_idx"
    ON "RiskCase"("tenantId", "customerId", "createdAt");
CREATE INDEX "RiskCase_tenantId_signal_createdAt_idx"
    ON "RiskCase"("tenantId", "signal", "createdAt");

ALTER TABLE "PromotionAttempt"
    ADD CONSTRAINT "PromotionAttempt_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RiskCase"
    ADD CONSTRAINT "RiskCase_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
