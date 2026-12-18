import type {Metadata} from 'next';
import {Home} from '@/components/Home';
export const metadata:Metadata={title:'RIVEXIS — Risk, Value, Execution, Analysis',description:'Evaluate financial decisions before capital is committed. Supported DeFi risk and transaction analysis alongside explicit manual portfolio, yield and exit scenarios.'};
export default function Page(){return <Home/>}
