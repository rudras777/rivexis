"""Independent exact cash-goal gross-up and lot-ceiling reference; no target imports."""
from fractions import Fraction as F
import json


def decimal_text(value):
    places = 0
    while 10**places % value.denominator:
        places += 1
        if places > 36:
            raise ValueError("Nonfinite reference input")
    digits = str(abs(value.numerator)*10**places//value.denominator).zfill(places+1)
    return ("-" if value < 0 else "") + (digits[:-places]+"."+digits[-places:] if places else digits)


def exact(value):
    return dict(numerator=str(value.numerator), denominator=str(value.denominator))


def ceil_lot(value, lot):
    return -((-value)//lot)*lot


cases = []
for index in range(32):
    cash, goal, price = F(index*7), F(300+index*13), F(7+index)
    restricted = F((index*7)//3)
    available, shortfall = cash-restricted, goal-(cash-restricted)
    sale_rate, loan_rate = F(index % 5, 100), F(index % 4, 100)
    sale_fixed, loan_fixed = F(index % 7), F(index % 6)
    sale_lot, loan_lot = F(index % 3+1, 100), F(index % 4+1, 10)
    sale = ceil_lot((shortfall+sale_fixed)/(price*(1-sale_rate)), sale_lot)
    loan = ceil_lot((shortfall+loan_fixed)/(1-loan_rate), loan_lot)
    sale_fee, loan_fee = sale_fixed+sale*price*sale_rate, loan_fixed+loan*loan_rate
    cap = "0" if index % 8 == 7 else None
    request = dict(schemaVersion="1", modelId="manual-cash-goal-planning", modelVersion="0.1.0",
        dataMode="MANUAL_HYPOTHETICAL", currentState=dict(schemaVersion="1", baseCurrency="USD",
            asOf="2026-12-06T00:00:00Z", cash=decimal_text(cash), restrictedCash=decimal_text(restricted),
            assets=[dict(id="manual:reference", quantity="1000", price=decimal_text(price), decimals=18,
                lockedQuantity=str(index % 4*10), collateralQuantity="0")], liabilities=[]),
        assetId="manual:reference", requiredWithdrawal=decimal_text(goal), saleExecutionPrice=decimal_text(price),
        saleQuantityLot=decimal_text(sale_lot), saleFeeFixed=decimal_text(sale_fixed), saleFeeRate=decimal_text(sale_rate),
        liabilityId="loan", borrowPrincipalLot=decimal_text(loan_lot), borrowFeeFixed=decimal_text(loan_fixed),
        borrowFeeRate=decimal_text(loan_rate), borrowPrincipalCap=cap)
    def row(amount, fee, gross, feasible):
        after = available+gross-fee
        return dict(status="FEASIBLE" if feasible else "INFEASIBLE", grossAmount=exact(amount), fee=exact(fee),
            availableCashAfter=exact(after) if feasible else None,
            withdrawalSurplus=exact(after-goal) if feasible else None)
    cases.append(dict(input=request, expected=dict(shortfall=exact(shortfall),
        sell=row(sale, sale_fee, sale*price, True), borrow=row(loan, loan_fee, loan, cap is None))))

print('{"referenceVersion":"cash-goal-v1","cases":[\n'+',\n'.join(json.dumps(case,separators=(",", ":")) for case in cases)+'\n]}')
