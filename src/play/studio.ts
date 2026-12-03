/** A printer sets the type backwards. Only collected Passport seals can be used as blocks. */
export const blocks: Record<string,{ name:string; clue:string; seal:string }> = {
  waterfront:{ name:'Waterfront', clue:'ripples beside the promenade',seal:'≈' },
  bazaar:{ name:'Main Bazaar', clue:'shutters facing the river',seal:'▤' },
  carpenter:{ name:'Carpenter Street', clue:'a row of shophouse roofs',seal:'⌂' },
  column:{ name:'Padungan Cat Column',clue:'cats surrounding a column',seal:'♜' },
  'great-cat':{ name:'Great Cat',clue:'a raised paw at the gate',seal:'✧' },
};

export function plateOrders(stamps:string[],photos:string[]) {
  const available = stamps.filter(s => Object.hasOwn(blocks,s));
  return available.flatMap(left => available.filter(right => left !== right).map(right => ({
    left,right,printed:photos.includes('plate:'+left+':'+right),
  })));
}

export function pullProof(stamps:string[],photos:string[],left:string,right:string,type:string[]) {
  const order = plateOrders(stamps,photos).find(p => p.left === left && p.right === right);
  if (!order || order.printed) return 'Choose an unprinted order.';
  if (type.length !== 2 || type[0] !== right || type[1] !== left) return 'The proof came out reversed. Set the right-hand picture first.';
  photos.push('plate:'+left+':'+right);
  return 'Proof signed · '+blocks[left].seal+' '+blocks[right].seal;
}
