// Fictional examples written for this browser demo. No model or private code is queried.
// Use the same functions for the code listing and the live boundary tests.
function refund(order) {
  return order.paid &&
    order.ageDays <= 30;
}
function shipping(total) {
  if (total >= 80) return 0;
  return 5;
}
function cache(response) {
  if (response.private) return false;
  return response.ok;
}
function sample(name,fn,label,values,run) {
    return {name,lines:fn.toString().split('\n'),label,values,run};
}
export const files = [
    sample('orders.ts',refund,'Paid order age in days',[29,30,31],
        ageDays=>refund({paid:true,ageDays})?'Refund allowed':'Refund denied'),
    sample('fees.ts',shipping,'Order total',[79,80,81],
        total=>'Shipping fee = '+shipping(total)),
    sample('cache.ts',cache,'Successful response type',['Public','Private'],
        type=>cache({private:type==='Private',ok:true})?'Cache allowed':'Cache blocked')
];
export const cases = [
    {label:'Refunds',query:'Can I refund a paid order on day 30?',answer:'No. A paid order must be less than 30 days old.',file:'orders.ts',line:3,verdict:'conflict',why:'The ≤ operator includes day 30. The citation exists, but the answer excludes a valid refund.'},
    {label:'Shipping',query:'How much is shipping if the total is 80?',answer:'Shipping is free at 80.',file:'fees.ts',line:2,verdict:'supported',why:'The condition includes 80 and returns zero. The cited line supports the answer.'},
    {label:'Privacy',query:'Can the cache store a private response?',answer:'Private responses stay out of the cache.',file:'cache.ts',line:null,verdict:'missing',why:'The answer matches line 2, but it came without a citation. Ask for a source before relying on it.'}
];
