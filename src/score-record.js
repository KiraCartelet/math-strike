export function canEnterTopFive(score,time,entries){
 if(score<=0)return false;
 const last=entries[4];return !last||score>last.score||score===last.score&&Math.floor(time)>last.time;
}
