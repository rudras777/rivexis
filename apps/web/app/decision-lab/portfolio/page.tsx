import type {Metadata} from 'next';
import {PortfolioWorkbench} from '../../../components/decision-lab/PortfolioWorkbench';
export const metadata:Metadata={title:'Manual Portfolio Decision Impact',description:'On-device manual holdings, action, stress and supplied-return portfolio research with explicit assumptions.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/portfolio'},robots:{index:false,follow:true}};
export default function Page(){return <PortfolioWorkbench/>}
