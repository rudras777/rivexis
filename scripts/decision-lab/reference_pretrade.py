"""Independent stdlib Fraction oracle. Never imports/calls the JavaScript models.

Print deterministic compact fixtures to stdout. No files/network/customer inputs.
The mandate equations, not the implementation's arithmetic, are the reference.
"""
from fractions import Fraction as F
import json

COMMON = dict(schemaVersion="1", modelVersion="0.1.0", dataMode="MANUAL_HYPOTHETICAL",
              baseCurrency="USD", assetId="manual:reference", asOf="2026-12-06T00:00:00Z")
cases = []


def finite_decimal(value):
    # Exact fixture serialization, including fractional base-unit quantities.
    denominator, places = value.denominator, 0
    while (10 ** places) % denominator:
        places += 1
        if places > 36:
            raise ValueError("Reference input is not a bounded finite decimal")
    units = abs(value.numerator) * 10 ** places // denominator
    text = str(units).zfill(places + 1)
    return ("-" if value < 0 else "") + (text[:-places] + "." + text[-places:] if places else text)


def emit(model, request, expected):
    cases.append(dict(input={**COMMON, "modelId": model, **request}, expected={
        key: None if value is None else dict(numerator=str(value.numerator), denominator=str(value.denominator))
        for key, value in expected.items()}))


for index in range(1, 17):
    q, entry, exit_price = F(index, 4), F(100 + index), F(80 + index * 4)
    rate, sold, cash = F(index, 1000), q / 2, F(100000)
    outlay = q * entry * (1 + rate)
    proceeds = sold * exit_price * (1 - rate)
    basis = outlay / 2
    emit("manual-spot", dict(quantity=finite_decimal(q), entryPrice=str(100 + index),
         exitPrice=str(80 + index * 4), saleQuantity=finite_decimal(sold), lotSize="0.001",
         availableCash="100000", entryFee=dict(kind="RATE", currency="QUOTE", value=f"0.{index:03d}"),
         exitFee=dict(kind="RATE", currency="QUOTE", value=f"0.{index:03d}"),
         entryOtherCosts="0", exitOtherCosts="0"), dict(acquisitionOutlay=outlay,
         saleNetProceeds=proceeds, assignedAcquisitionBasis=basis, remainingAcquisitionBasis=basis,
         modeledRealizedPnL=proceeds-basis, remainingQuantity=q-sold, remainingCash=cash-outlay+proceeds,
         breakEvenExitPrice=basis/(sold*(1-rate)), returnOnAssignedAcquisitionOutlay=(proceeds-basis)/basis))

for index in range(1, 17):
    q, entry, exit_price = F(index), F(20 + index), F(30 + index)
    entry_fee, exit_fee = F(1, 10), F(1, 100)
    acquired = q - entry_fee
    sold = acquired / 2
    debit = sold * (1 + exit_fee)
    outlay = q * entry
    basis = outlay * debit / acquired
    proceeds = sold * exit_price
    emit("manual-spot", dict(quantity=str(index), entryPrice=str(20+index), exitPrice=str(30+index),
         saleQuantity=finite_decimal(sold), lotSize="0.001", availableCash="100000",
         entryFee=dict(kind="FIXED", currency="BASE", value="0.1"),
         exitFee=dict(kind="RATE", currency="BASE", value="0.01"), entryOtherCosts="0", exitOtherCosts="0"),
         dict(acquiredNetQuantity=acquired, inventoryDebit=debit, acquisitionOutlay=outlay,
              assignedAcquisitionBasis=basis, remainingAcquisitionBasis=outlay-basis,
              remainingQuantity=acquired-debit, saleNetProceeds=proceeds,
              modeledRealizedPnL=proceeds-basis, breakEvenExitPrice=basis/sold))

for index in range(1, 17):
    for side, sign in [("LONG", 1), ("SHORT", -1)]:
        q, multiplier, entry, exit_price = F(index), F(1, 2), F(100), F(90+index)
        units, exit_rate, margin, funding = q*multiplier, F(1, 1000), F(1000), F(index-8)
        notional, entry_fee, other = units*entry, F(2), F(1)
        gross, fixed = sign*units*(exit_price-entry), entry_fee+other+funding
        net = gross-fixed-units*exit_price*exit_rate
        break_even = (notional+fixed)/(units*(1-exit_rate)) if sign == 1 else (notional-fixed)/(units*(1+exit_rate))
        emit("manual-linear", dict(side=side, quantity=str(index), multiplier="0.5", entryPrice="100",
             exitPrice=str(90+index), allocatedEquity="1000", entryFee="2", exitFeeRate="0.001",
             fundingPaid=str(index-8), otherCosts="1"), dict(entryNotional=notional, grossPnL=gross,
             netPnL=net, effectiveLeverage=notional/margin, theoreticalRemainingEquity=margin+net,
             returnOnAllocatedEquity=net/margin, breakEvenExitPrice=break_even if break_even > 0 else None))

for index in range(1, 17):
    budget, fixed, unit_cost, lot = F(100), F(index), F(1, 2), F(3, 10)
    capital, cap, capital_unit = F(500+index*100), F(5000), F(100)
    limit = min((budget-fixed)/(5+unit_cost), cap/100, (capital-fixed)/capital_unit)
    q = (limit // lot)*lot
    loss, required = q*(5+unit_cost)+fixed, q*capital_unit+fixed
    reward = q*(10-unit_cost)-fixed
    emit("manual-sizing", dict(equity="10000", riskFraction="0.01", side="LONG", entryPrice="100",
         stopPrice="95", targetPrice="110", multiplier="1", fixedCosts=str(index), perUnitCosts="0.5",
         lotSize="0.3", maxExposure="5000", availableCapital=str(500+index*100), capitalPerUnit="100"),
         dict(quantity=q, modeledStopLoss=loss, netTargetPnL=reward, netRewardRisk=reward/loss,
              capitalRequired=required, riskSlack=budget-loss, capitalSlack=capital-required, exposureSlack=cap-q*100))

for index in range(1, 17):
    current, unlock, burn = F(1000000), F(index*10000), F(index*100)
    future, current_cap, future_cap = current+unlock-burn, F(2000000), F(1000000+index*10000)
    current_price, price = current_cap/current, future_cap/future
    emit("manual-dilution", dict(currentCirculatingSupply="1000000", unlocksIntoCirculation=str(index*10000),
         burnsFromCirculation=str(index*100), currentMarketCap="2000000", futureMarketCap=str(1000000+index*10000),
         fullyDilutedSupply="2000000", fullyDilutedSupplyKind="MAXIMUM", holdings="100"), dict(futureCirculatingSupply=future,
         currentImpliedPrice=current_price, futureImpliedPrice=price, supplyChange=future/current-1,
         conditionalPriceChange=price/current_price-1, futureFDV=price*2000000, futureHoldingValue=price*100))

print('{"oracle":"Python stdlib fractions.Fraction; mandate equations; no target import","cases":[\n'
      + ',\n'.join(json.dumps(case, separators=(",", ":")) for case in cases) + '\n]}')
