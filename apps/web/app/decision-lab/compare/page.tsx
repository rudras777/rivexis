import type {Metadata} from 'next';
import {BorrowSellWorkbench} from '../../../components/decision-lab/BorrowSellWorkbench';
export const metadata:Metadata={title:'Manual sale and loan comparison',description:'Compare explicit manual cash-goal scenarios under the same horizon. No live data or execution.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/compare'},robots:{index:false,follow:true}};
export default function Page(){return <BorrowSellWorkbench/>}
