// Decision register for the pilot. Neither voting mode is enabled. The project
// charter still requests YouTube comments; the website ballot is an owner-approved conditional fallback
// local rehearsal, never an automatic fallback or additive second count.
export function votingSourceReadiness(){
 return {
  requested:'youtube-comments',active:null,automaticFallback:false,combineSources:false,
  fallback:{mode:'website-member',approved:true,approvedOn:'2026-12-26',condition:'YouTube contest voting permission cannot be confirmed',activation:'separate qualified Master Control release'},
  modes:[
   {mode:'youtube-comments',status:'blocked',eligibility:'One valid vote per YouTube channel per match attempt',
    requirements:['documented contest-use and retention permission','verified API access and shared quota','confirmed publication and moderation rule','trusted durable settlement']},
   {mode:'website-member',status:'approved-fallback-fixture-only',eligibility:'One valid vote per existing signed-in active CCG member per match attempt',
    requirements:['document preferred-source permission outcome and select one source before launch','restored qualified registration and shared member authentication','durable unique ballot and atomic settlement in existing backend','privacy, retention, CSRF, rate-limit and abuse qualification','qualified publication/media rights and release gates']}
  ]
 };
}
