/** Presentation rules used only by the category garden. */
export const categoryFlowers=[
 {kind:'cosmos',name:'코스모스',color:'#ef83c0',petals:8,length:.9,width:.56,cup:.08,disc:.10},
 {kind:'sunflower',name:'해바라기',color:'#f3c34f',petals:15,length:.76,width:.25,cup:.04,disc:.28},
 {kind:'iris',name:'아이리스',color:'#81a3ff',petals:6,length:1.06,width:.38,cup:.24,disc:.07},
 {kind:'daisy',name:'데이지',color:'#f0f4e5',petals:12,length:.68,width:.20,cup:.02,disc:.17},
 {kind:'tulip',name:'튤립',color:'#ff9274',petals:6,length:.74,width:.65,cup:.62,disc:.07},
 {kind:'bellflower',name:'초롱꽃',color:'#b894ed',petals:5,length:.71,width:.48,cup:.44,disc:.07},
]as const;
export type CategoryFlower=typeof categoryFlowers[number];
export function gardenGrowth(value:number){
 const count=Number.isFinite(value)?Math.max(0,Math.floor(value)):0;
 const growth=Math.min(1,Math.log1p(count)/Math.log(21));
 return {count,stage:count===0?'새싹':count===1?'줄기 성장':count<4?'꽃봉오리':count<8?'개화':'만개',
  stemHeight:.42+growth*1.16,bloomSize:count===0?0:.19+growth*.85,openness:count<2?0:Math.min(1,(count-1)/7),
  leafSize:.42+growth*.4,scale:.62+growth*.18};
}
export type GardenGrowth=ReturnType<typeof gardenGrowth>;
