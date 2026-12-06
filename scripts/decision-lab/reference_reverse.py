"""Independent Fraction-only closed-form references; no target import/network."""
from fractions import Fraction as F
import json

COMMON = dict(schemaVersion="1", modelVersion="0.1.0", dataMode="MANUAL_HYPOTHETICAL",
              baseCurrency="USD", assetId="manual:reference", asOf="2026-12-06T00:00:00Z")
cases = []


def emit(model, inputs, expected):
    cases.append(dict(input={**COMMON, "modelId": model, **inputs}, expected={
        key: dict(numerator=str(value.numerator), denominator=str(value.denominator))
        for key, value in expected.items()}))


for index in range(1, 17):
    shock, lot, budget = F(index, 100), F(1, 100), F(200)
    raw = budget / shock
    q = (raw // lot) * lot
    emit("manual-loss-budget", dict(capital="10000", riskFraction="0.02", adverseShockFraction=f"0.{index:02d}",
         fixedCosts="0", variableCostRate="0", existingStressLoss="0", existingExposure="0",
         maxTotalExposure="1000000", availableCapital="1000000", capitalPerNotional="1", notionalLot="0.01"),
         dict(lossBudget=budget, maximumModeledAdditionalNotional=q, newModeledStressLoss=q*shock,
              totalModeledStressLoss=q*shock, riskSlack=budget-q*shock, capitalRequired=q,
              exposureSlack=F(1000000)-q, capitalSlack=F(1000000)-q))

for index in range(1, 17):
    shock, variable, fee, lot = F(index, 100), F(1, 100), F(index), F(1, 100)
    budget, old_loss, old_exposure = F(200), F(index*2), F(100)
    available, cap = F(1000+index*20), F(10000)
    raw = min((budget-old_loss-fee)/(shock+variable), cap-old_exposure, (available-fee)/(1+variable))
    q = (raw // lot)*lot
    new_loss, capital_used = q*(shock+variable)+fee, q*(1+variable)+fee
    emit("manual-loss-budget", dict(capital="10000", riskFraction="0.02", adverseShockFraction=f"0.{index:02d}",
         fixedCosts=str(index), variableCostRate="0.01", existingStressLoss=str(index*2), existingExposure="100",
         maxTotalExposure="10000", availableCapital=str(1000+index*20), capitalPerNotional="1", notionalLot="0.01"),
         dict(maximumModeledAdditionalNotional=q, newModeledStressLoss=new_loss,
              totalModeledStressLoss=old_loss+new_loss, riskSlack=budget-old_loss-new_loss,
              capitalRequired=capital_used, exposureSlack=cap-old_exposure-q, capitalSlack=available-capital_used))

for index in range(1, 17):
    weighted, debt, threshold, fee, available = F(8000+100*index), F(5000+10*index), F(4, 5), F(1), F(1000000)
    for objective in ["REPAY_TO_TARGET", "ADD_COLLATERAL_TO_TARGET", "MAX_ADDITIONAL_DEBT"]:
        h = F(13, 10) if objective == "MAX_ADDITIONAL_DEBT" else F(2)
        if objective == "REPAY_TO_TARGET":
            raw = max(F(0), debt-weighted/h)
            q = -((-raw)//F(3, 100))*F(3, 100)
            after_debt, after_weighted = debt-q, weighted
        elif objective == "ADD_COLLATERAL_TO_TARGET":
            raw = max(F(0), (h*debt-weighted)/threshold)
            q = -((-raw)//F(7, 100))*F(7, 100)
            after_debt, after_weighted = debt, weighted+q*threshold
        else:
            raw = max(F(0), weighted/h-debt)
            q = (min(raw, F(10000))//F(1, 50))*F(1, 50)
            after_debt, after_weighted = debt+q, weighted
        required = fee if objective == "MAX_ADDITIONAL_DEBT" else q+fee
        emit("manual-collateral-target", dict(objective=objective, weightedCollateral=str(8000+100*index),
             debt=str(5000+10*index), targetHealth="1.3" if objective == "MAX_ADDITIONAL_DEBT" else "2",
             addedCollateralThreshold="0.8", availableCapital="1000000", fixedActionCost="1",
             repaymentLot="0.03", borrowLot="0.02", collateralValueLot="0.07",
             additionalBorrowCap="10000", allowFullRepayment=True),
             dict(minimumOrMaximumUnroundedAmount=raw, candidateAmount=q,
                  beforeIllustrativeHealth=weighted/debt, afterIllustrativeHealth=after_weighted/after_debt,
                  afterDebtValue=after_debt, afterWeightedCollateral=after_weighted,
                  capitalRequired=required, capitalSlack=available-required,
                  targetWeightedSlack=after_weighted-h*after_debt))

print('{"oracle":"Python stdlib Fraction; independent closed forms; no target import","cases":[\n'
      + ',\n'.join(json.dumps(case, separators=(",", ":")) for case in cases) + '\n]}')
