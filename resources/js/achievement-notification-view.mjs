import {createAchievementQueue} from "./achievement-notification-queue.mjs";
const instances=new WeakMap();
export function mountAchievementNotifications(doc=document){
 if(instances.has(doc))return instances.get(doc);
 const win=doc.defaultView;
 if(!doc.body||!win)return null;
 const css="/resources/css/achievement-notifications.css";
 if(!doc.querySelector(`link[href="${css}"]`)){
  const link=doc.createElement("link");link.rel="stylesheet";link.href=css;doc.head.append(link);
 }
 const host=doc.createElement("aside");host.className="ccg-achievement-notice";host.hidden=true;
 const emblem=doc.createElement("span");emblem.className="ccg-achievement-notice__emblem";emblem.textContent="★";emblem.setAttribute("aria-hidden","true");
 const body=doc.createElement("div");body.className="ccg-achievement-notice__body";body.setAttribute("role","status");body.setAttribute("aria-live","polite");body.setAttribute("aria-atomic","true");
 const kicker=doc.createElement("span");kicker.className="ccg-achievement-notice__kicker";kicker.textContent="ACHIEVEMENT UNLOCKED";
 const title=doc.createElement("strong"),description=doc.createElement("span");
 title.className="ccg-achievement-notice__title";description.className="ccg-achievement-notice__description";
 const close=doc.createElement("button");close.type="button";close.className="ccg-achievement-notice__close";close.textContent="×";close.setAttribute("aria-label","Dismiss achievement notification");
 body.append(kicker,title,description);host.append(emblem,body,close);doc.body.append(host);
 const queue=createAchievementQueue({show(notice){host.dataset.rarity=notice.rarity;host.hidden=false;title.textContent=notice.title;description.textContent=notice.description;description.hidden=!notice.description;},hide(){host.hidden=true;title.textContent="";description.textContent="";},schedule:(fn,ms)=>win.setTimeout(fn,ms),cancel:id=>win.clearTimeout(id)});
 close.addEventListener("click",queue.dismiss);
 const controller=Object.freeze({enqueue:queue.enqueue,reset:queue.reset,dispose(){queue.dispose();host.remove();instances.delete(doc);}});
 instances.set(doc,controller);return controller;
}
