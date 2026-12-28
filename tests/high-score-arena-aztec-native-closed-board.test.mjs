import assert from 'node:assert/strict';
import test from 'node:test';
import {assertAztecClosedBoard} from '../scripts/high-score-arena/aztec-native-closed-board.mjs';

const closed=()=>({children:[
 {textContent:'COMMUNITY TOP 10'},
 {children:Array.from({length:10},(_,i)=>({children:[
  {textContent:'#'+(i+1)+' —'},{textContent:'—'}
 ]}))},
 {textContent:'SCORING CLOSED'}
]});
test('native evidence accepts ten empty closed leaderboard ranks',()=>{
 assert.doesNotThrow(()=>assertAztecClosedBoard(closed()));
});
for(const [name,damage] of [
 ['outdated pending label',b=>b.children[2].textContent='LEADERBOARD PENDING'],
 ['missing rank',b=>b.children[1].children.pop()],
 ['unexpected points',b=>b.children[1].children[0].children[1].textContent='3930'],
 ['unexpected member',b=>b.children[1].children[0].children[0].textContent='#1 Player'],
 ['outdated top-five heading',b=>b.children[0].textContent='COMMUNITY TOP 5']
]){
 test('native evidence rejects '+name,()=>{
  const board=closed();damage(board);assert.throws(()=>assertAztecClosedBoard(board));
 });
}
