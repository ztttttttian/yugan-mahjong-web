export const algorithms=Object.freeze([
 {value:'rules',label:'规则',description:'按向听、进张和公开牌况评分，选择合法动作。'},
 {value:'mcts',label:'MCTS 搜索树',description:'用 UCT 树搜索、随机摸牌模拟和结果回传评估动作。'},
 {value:'neural',label:'神经网络',description:'用已训练的多层神经网络评估动作后状态。'},
 {value:'hybrid',label:'三者结合',description:'融合规则先验、神经网络价值与 PUCT 搜索。'},
]);
export const isAlgorithm=value=>algorithms.some(item=>item.value===value);
