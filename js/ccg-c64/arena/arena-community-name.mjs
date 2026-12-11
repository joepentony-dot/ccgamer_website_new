/** Deterministic UTF-8 scalar policy, mirrored in private top5_valid_name SQL.
 * Count Unicode code points, not UTF-16 units; no locale-dependent classes.
 * Reject controls, explicit format/directional characters, private-use,
 * noncharacters, @/angle brackets, and Unicode whitespace at either edge.
 */
export function validArenaCommunityName(name){
 if(typeof name!=='string'||name.length>128)return false;
 const chars=Array.from(name,c=>c.codePointAt(0));
 if(chars.length<1||chars.length>64)return false;
 const between=(c,a,b)=>c>=a&&c<=b;
 return chars.every((c,i)=>!(
   between(c,0,31)||between(c,127,159)||[60,62,64,173,1564,6158,65279].includes(c)||
   between(c,8203,8207)||between(c,8232,8238)||between(c,8288,8303)||
   between(c,55296,63743)||between(c,64976,65007)||
   between(c,983040,1048573)||between(c,1048576,1114109)||
   [65534,65535].includes(c%65536)||
   ((i===0||i===chars.length-1)&&([32,160,5760,8239,8287,12288].includes(c)||between(c,8192,8202)))
 ));
}
