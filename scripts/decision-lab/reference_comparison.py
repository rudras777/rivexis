"""Independent Fraction reference for common-horizon sale/loan wealth accounting."""
from fractions import Fraction as F
import json


def decimal_text(value):
    places = 0
    while 10**places % value.denominator:
        places += 1
        if places > 36:
            raise ValueError("Nonfinite reference input")
    units = abs(value.numerator)*10**places//value.denominator
    text = str(units).zfill(places+1)
    return ("-" if value < 0 else "") + (text[:-places]+"."+text[-places:] if places else text)


cases = []
as_of, horizon = "2026-12-06T00:00:00Z", "2027-12-06T00:00:00Z"
for index in range(1, 33):
    held, entry, terminal = F(20+index % 5), F(1000+10*index), F(800+30*index)
    needed, sale_fee, loan_fee, lot = F(1000+50*index), F(3*index), F(5*index), F(1, 10000)
    sold = -((-(needed+sale_fee)/entry)//lot)*lot
    sale_cash = sold*entry-sale_fee-needed
    principal, new_rate = needed+loan_fee, F(100+index, 1000)
    existing_debt, old_interest = F(500), F(25)
    old_owed = existing_debt+old_interest
    new_interest, new_owed = principal*new_rate, principal*(1+new_rate)
    sale_equity = (held-sold)*terminal+sale_cash-old_owed
    loan_equity = held*terminal-old_owed-new_owed
    request = dict(schemaVersion="1", modelId="manual-strategy-comparison", modelVersion="0.1.0",
        dataMode="MANUAL_HYPOTHETICAL", baseCurrency="USD", asOf=as_of, horizonAt=horizon,
        currentState=dict(schemaVersion="1", baseCurrency="USD", asOf=as_of, cash="0",
            assets=[dict(id="manual:reference", quantity=decimal_text(held), price=decimal_text(entry), decimals=18)],
            liabilities=[dict(id="existing", assetId="currency:usd", quantity="500", price="1")]),
        terminalPrices=[dict(assetId="manual:reference", price=decimal_text(terminal))],
        debtInterestTerms=[dict(liabilityId="existing", terms=dict(convention="SIMPLE_ACT_365F", annualRate="0.05")),
            dict(liabilityId="new", terms=dict(convention="SIMPLE_ACT_365F", annualRate=f"0.{100+index:03d}"))],
        requiredWithdrawal=decimal_text(needed), minimumEndingEquity=None, selectedMetric="ENDING_EQUITY",
        candidates=[dict(id="sell", actions=[dict(kind="sell", assetId="manual:reference", quantity=decimal_text(sold), executionPrice=decimal_text(entry), fee=decimal_text(sale_fee))]),
            dict(id="borrow", actions=[dict(kind="borrow", liabilityId="new", amount=decimal_text(principal), fee=decimal_text(loan_fee))])])
    values = dict(saleEquity=sale_equity, loanEquity=loan_equity,
        saleWealthWithWithdrawal=sale_equity+needed, loanWealthWithWithdrawal=loan_equity+needed,
        saleFee=sale_fee, loanFee=loan_fee, loanTotalInterest=old_interest+new_interest,
        loanTotalDebt=old_owed+new_owed, breakEven=(new_owed+sale_cash)/sold,
        loanMinusSale=loan_equity-sale_equity)
    cases.append(dict(input=request, expected={key:dict(numerator=str(v.numerator), denominator=str(v.denominator)) for key, v in values.items()}))

print('{"oracle":"Python stdlib Fraction; independent wealth/flow/accrual equations; no target import","cases":[\n'
      + ',\n'.join(json.dumps(case, separators=(",", ":")) for case in cases) + '\n]}')
