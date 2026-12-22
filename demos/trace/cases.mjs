// Fictional examples written for this browser demo. No model or private code is queried.
export const files = [
    {name:'orders.ts', lines:['function refund(order) {','  return order.paid &&','    order.ageDays <= 30;','}']},
    {name:'fees.ts', lines:['function shipping(total) {','  if (total >= 80) return 0;','  return 5;','}']},
    {name:'cache.ts', lines:['function cache(response) {','  if (response.private) return false;','  return response.ok;','}']}
];
export const cases = [
    {label:'Refunds',query:'Can I refund a paid order on day 30?',answer:'No. A paid order must be less than 30 days old.',file:'orders.ts',line:3,verdict:'conflict',why:'The ≤ operator includes day 30. The citation exists, but the answer excludes a valid refund.'},
    {label:'Shipping',query:'How much is shipping if the total is 80?',answer:'Shipping is free at 80.',file:'fees.ts',line:2,verdict:'supported',why:'The condition includes 80 and returns zero. The cited line supports the answer.'},
    {label:'Privacy',query:'Can the cache store a private response?',answer:'Private responses stay out of the cache.',file:'cache.ts',line:null,verdict:'missing',why:'The answer matches line 2, but it came without a citation. Ask for a source before relying on it.'}
];
