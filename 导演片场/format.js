export const aspects={'21:9':21/9,'16:9':16/9,'4:3':4/3,'1:1':1,'3:4':3/4,'9:16':9/16};
export const aspect=r=>Object.hasOwn(aspects,r)?aspects[r]:16/9;
export const dimensions=(w,r)=>[2*Math.round(w*Math.min(1,r)/2),2*Math.round(w/Math.max(1,r)/2)];
export function visual(brief={}){
 const {style,stylePrompt,ratio}=brief;
 return [(style&&style!=='无风格')?'视觉风格「'+style+'」'+(stylePrompt?'　'+stylePrompt:''):'',Object.hasOwn(aspects,ratio)?'画幅 '+ratio+'，'+(aspect(ratio)<1?'纵深分层，优先单人反应和纵向调度':aspect(ratio)>1.9?'横向宽构图，交代人物距离和留白':'按人物关系组织构图'):''].filter(Boolean).join('\n')
}
