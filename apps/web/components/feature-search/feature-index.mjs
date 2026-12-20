// Public product names and fixed internal destinations only. No account data or providers.
export const FEATURES = Object.freeze([
  ['Overview','/workspace/overview','dashboard balances summary',true],
  ['LiquidationGuard','/workspace','lending collateral debt aave morpho health factor liquidation risk',true],
  ['Scenario Lab','/workspace/scenarios','stress testing price shocks sensitivity scenario analysis',true],
  ['Defense Frontier','/workspace/frontier','defense planner repayment supply alternatives budget',true],
  ['GasGuard','/workspace/transactions','transaction gas fees allowance simulation',true],
  ['Risk Reports','/workspace/reports','monitoring bounded checks saved evidence decision reports',true],
  ['Wallets','/workspace/wallets','wallet connect address access',true],
  ['Contracts','/workspace/contracts','contract abi onchain on-chain inspect',true],
  ['Networks','/workspace/networks','network chain ethereum',true],
  ['Historical Records','/workspace/history','history previous analyses',true],
  ['Settings','/workspace/settings','account profile appearance preferences',true],
  ['Decision Lab','/decision-lab','manual balance sheet financial twin',false],
  ['Pre-Trade','/decision-lab/pre-trade','pretrade spot linear profit loss pnl sizing stop token dilution',false],
  ['Reverse Risk','/decision-lab/reverse-risk','loss budget reverse solver exposure limit',false],
  ['Borrow vs Sell','/decision-lab/compare','comparison liquidity loan sale cash goal',false],
  ['Portfolio Impact','/decision-lab/portfolio','holdings allocation rebalance stress weights',false],
  ['Allocation Candidates','/decision-lab/allocation','allocation optimizer sampled candidates weights covariance costs rebalance frontier return floor comparison',false],
  ['Bootstrap Research','/decision-lab/bootstrap','bootstrap seeded simulation simulations advanced monte carlo resampling distribution',false],
  ['Sequence Comparison','/decision-lab/sequences','sequence comparison ordered actions buy sell borrow repay',false],
  ['Supplied Path Replay','/decision-lab/replay','supplied historical returns path replay nav drawdown buy and hold',false],
  ['Hidden Exposure','/decision-lab/exposure','look through underlying wrapper lp composition dependency graph exposure',false],
  ['Hedge Comparison','/decision-lab/hedge','hedge hedging funding basis margin linear exposure pnl',false],
  ['Return Research','/decision-lab/returns','csv import statistics benchmark volatility sharpe drawdown',false],
  ['Yield Analysis','/decision-lab/yield','yield apr apy lending staking pool lp rewards interest',false],
  ['Exit Analysis','/decision-lab/exit','exit liquidity order book slippage pool proceeds',false],
  ['Decision Review','/decision-lab/review','thesis invalidation rule replay outcome actual comparison review history',false],
  ['Decision Journal','/decision-lab/journal','journal file reports replay revisions',false],
  ['Methodology','/methodology','formulas sources models coverage limitations',false],
  ['Documentation','/docs','docs help guide',false],
  ['About Rivexis','/about','about risk value execution analysis',false],
  ['Privacy Policy','/privacy','privacy personal data cookies',false],
  ['Cookie Policy','/cookies','cookie consent preferences',false],
  ['Security & Privacy','/security','security noncustodial read only protection',false],
].map(([name,href,keywords,protectedRoute])=>Object.freeze({name,href,keywords,protectedRoute})));

const normalize=value=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const popular=['LiquidationGuard','Pre-Trade','Portfolio Impact','Yield Analysis','Exit Analysis','Decision Journal','GasGuard','Settings'];
export function searchFeatures(query){
  if(typeof query!=='string')return [];
  const text=normalize(query.slice(0,96));
  if(!text)return popular.map(name=>FEATURES.find(feature=>feature.name===name));
  const words=text.split(' ');
  return FEATURES.map((feature,index)=>{
    const name=normalize(feature.name),all=`${name} ${normalize(feature.keywords)}`;
    return {feature,index,match:words.every(word=>all.includes(word)),score:name===text?0:name.startsWith(text)?1:name.includes(text)?2:3};
  }).filter(item=>item.match).sort((a,b)=>a.score-b.score||a.index-b.index).slice(0,8).map(item=>item.feature);
}
