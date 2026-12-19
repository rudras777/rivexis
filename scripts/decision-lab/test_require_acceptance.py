import itertools
import unittest
from require_acceptance import REQUIRED, accepted

class AcceptanceGateTests(unittest.TestCase):
    def test_all_failure_skip_cancel_timeout_and_missing_combinations_fail_closed(self):
        states=('success','failure','cancelled','skipped','timed_out',None)
        for combination in itertools.product(states,repeat=3):
            result={key:value for key,value in zip(REQUIRED,combination) if value is not None}
            self.assertEqual(accepted(result),all(value=='success' for value in combination),combination)

    def test_unrelated_success_cannot_replace_a_required_group(self):
        self.assertFalse(accepted({'OTHER_RESULT':'success'}))
        self.assertFalse(accepted({key:'SUCCESS' for key in REQUIRED}))

if __name__=='__main__':
    unittest.main()
