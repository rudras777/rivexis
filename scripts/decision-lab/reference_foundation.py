"""Independent exact-arithmetic reference: Python standard-library Fraction.

No target JS imports, provider access, randomness, credentials or third-party
packages. Prints reproducible fixture JSON; does not overwrite evidence files.
"""
import json
from fractions import Fraction


def exact(value):
    return {"numerator": str(value.numerator), "denominator": str(value.denominator)}


cases = []
for case in range(1, 65):
    cash = Fraction(10000 + case)
    quantity = Fraction(case + 2)
    price = Fraction(case * 7 + 100, 100)
    debt = Fraction(case * 3)
    bought = Fraction(case, 100)
    fee = Fraction(case, 1000)
    borrowing = Fraction(case * 11)
    equity = cash + quantity * price - debt
    cases.append({
        "id": f"fraction-{case:02}",
        "input": {"cash": str(10000 + case), "quantity": str(case + 2),
                  "price": f"{(case*7+100)//100}.{(case*7+100)%100:02}",
                  "debt": str(case*3), "bought": f"0.{case:02}",
                  "fee": f"0.{case:03}", "borrowing": str(case*11)},
        "expected": {"equity": exact(equity),
                     "cashAfterBuy": exact(cash - bought * price - fee),
                     "quantityAfterBuy": exact(quantity + bought),
                     "equityAfterBuy": exact(equity - fee),
                     "equityAfterBorrow": exact(equity - fee),
                     "cashAfterBorrow": exact(cash + borrowing - fee)},
    })
print('{\n  "reference": "Python stdlib Fraction; independent balance-sheet equations",')
print('  "version": "1",\n  "cases": [')
print(',\n'.join('    ' + json.dumps(case, sort_keys=True) for case in cases))
print('  ]\n}')
