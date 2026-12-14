export const algorithms=Object.freeze([
<<<<<<< Updated upstream
 {value:'rules',label:'规则',description:'按向听数与有效进张评估取舍。',detail:'规则评估'},
 {value:'mcts',label:'MCTS 搜索树',description:'抽样可能的摸牌并搜索后续摸打。',detail:'蒙特卡洛树搜索'},
 {value:'neural',label:'神经网络',description:'已训练的本地轻量网络评估牌形。',detail:'本地模型推理'},
 {value:'hybrid',label:'三者结合',description:'规则与网络共同引导树搜索。',detail:'规则 + MCTS + 神经网络'}
]);
export const isAlgorithm=id=>algorithms.some(a=>a.value===id);
=======
  {value:'rules',label:'规则',description:'按牌形向听与有效进张评估取舍。',detail:'规则评估'},
  {value:'mcts',label:'MCTS 搜索树',description:'抽样可能的摸牌，搜索后续摸打。',detail:'蒙特卡洛树搜索'},
  {value:'neural',label:'神经网络',description:'由本地训练的轻量网络评估手牌潜力。',detail:'离线模型推理'},
  {value:'hybrid',label:'三者结合',description:'规则与网络引导搜索，共同评估。',detail:'规则 + MCTS + 神经网络'},
]);
export const isAlgorithm=value=>algorithms.some(option=>option.value===value);
>>>>>>> Stashed changes
