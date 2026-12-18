export interface LandingExample {
 classification:string;model:string;
 baseline:{hf:string;raw:string;collateral:string;debt:string;threshold:string};
 sensitivity:{shock:number;raw:string;label:string}[];
 capital:{capital:number;repay:string;supply:string}[];
 selected:{capital:string;hf:string;raw:string;quantity:string;symbol:string;kind:string;execution:string;feasibility:string};
 comparison:{action:string;capital:number;hf:string;raw:string;selected:boolean}[];
 withdrawal:{quantity:string;collateral:string;debt:string;hf:string};
 portfolio:{before:{id:string;label:string;percent:string}[];after:{id:string;label:string;percent:string}[]};
}
export function landingExample():LandingExample;
