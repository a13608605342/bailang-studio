// All coordinates are in the same local metres as the rendered template.
// The open end is the off-set access point. The far end is a solid wall.
export const hall={
 w:4.6,d:15,h:3.2,walkWidth:3.8,walkDepth:14.4,landing:4.2,
 bays:[-5.04,-.04,4.96].map((door,i)=>({door,board:door+1.72,label:['远端','中段','入口侧'][i]})),
 boardX:-2.09,boardWidth:1.55,
 entry:{x:.68,z:6.72},exit:{x:-.48,z:-5.74},
 // Conservative, pivot-centred extents from localBounds(model(kind)), including the full canopy.
 furniture:{bench:[2,.96,.61],plant:[1.54,1.96,1.43],bag:[.4,.55,.32]}
};
export const templateBounds=s=>s.shell||(s.template==='hall'?hall:null);
