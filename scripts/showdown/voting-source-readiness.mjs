// Decision register for the pilot. Neither voting mode is enabled. The project
// charter still requests YouTube comments; the website ballot is an alternative
// local rehearsal, never an automatic fallback or additive second count.
export function votingSourceReadiness(){
 return {
  requested:'youtube-comments',active:null,automaticFallback:false,combineSources:false,
  modes:[
   {mode:'youtube-comments',status:'blocked',eligibility:'One valid vote per YouTube channel per match attempt',
    requirements:['documented contest-use and retention permission','verified API access and shared quota','confirmed publication and moderation rule','trusted durable settlement']},
   {mode:'website-member',status:'alternative-fixture-only',eligibility:'One valid vote per existing signed-in active CCG member per match attempt',
    requirements:['explicit owner acceptance of changed voter identity and workflow','restored qualified registration and shared member authentication','durable unique ballot and atomic settlement in existing backend','privacy, retention, CSRF, rate-limit and abuse qualification','qualified publication/media rights and release gates']}
  ]
 };
}
