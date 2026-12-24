// Presentation-only projection of the existing validated Arena board model.
// No transport, authentication, score submission or inferred personal ranking.
export function mobileArenaSummary(model,{personal=null,privateBoard=false}={}){
  const rows=[];
  if(!privateBoard && model?.status==="ranked" && Array.isArray(model.rows)){
    for(const row of model.rows.slice(0,3)){
      if(!Number.isSafeInteger(row?.rank)||row.rank!==rows.length+1||
        typeof row.name!=="string"||!row.name.trim()||
        !Number.isSafeInteger(row.score)||row.score<0) break;
      rows.push(Object.freeze({rank:row.rank,name:row.name,score:row.score}));
    }
  }
  const best=!privateBoard&&Number.isSafeInteger(personal?.best)&&personal.best>=0?personal.best:null;
  const rank=!privateBoard&&Number.isSafeInteger(personal?.rank)&&personal.rank>0?personal.rank:null;
  return Object.freeze({rows:Object.freeze(rows),best,rank,
    status:privateBoard?"private":rows.length?"ranked":model?.status==="empty"?"empty":"unavailable"});
}
