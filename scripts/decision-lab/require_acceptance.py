"""Fail closed when any required Decision Lab workflow group did not succeed."""
import os
import sys

REQUIRED = ('MODELS_RESULT', 'BROWSERS_RESULT', 'COMPILED_RESULT')

def accepted(results):
    return all(results.get(key) == 'success' for key in REQUIRED)

if __name__ == '__main__':
    if not accepted(os.environ):
        print('Decision Lab acceptance incomplete: all model, three-browser and compiled groups must succeed.')
        sys.exit(1)
    print('Decision Lab acceptance passed: models, all three browsers and compiled workflows.')
