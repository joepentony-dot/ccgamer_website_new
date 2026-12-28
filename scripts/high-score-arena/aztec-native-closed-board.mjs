// Shared local native-evidence assertion. This is intentionally presentation-only.
import assert from 'node:assert/strict';

export function assertAztecClosedBoard(board) {
 const [title,rows,note]=board.children;
 assert.equal(board.children.length,3);
 assert.equal(title.textContent,'COMMUNITY TOP 10');
 assert.equal(note.textContent,'SCORING CLOSED');
 assert.equal(rows.children.length,10);
 for(const [index,row] of rows.children.entries()){
  assert.equal(row.children.length,2);
  assert.equal(row.children[0].textContent,'#'+(index+1)+' —');
  assert.equal(row.children[1].textContent,'—');
 }
}
