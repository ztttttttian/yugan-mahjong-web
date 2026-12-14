// A real two-hidden-layer MLP; trained weights are supplied by neural-model.js.
export function forward(input, model, keep = false) {
  const layers = [input];
  for (let at = 0; at < model.layers.length; at++) {
    const { weights, biases, inputSize, outputSize } = model.layers[at];
    const previous = layers.at(-1), output = new Float64Array(outputSize);
    for (let j = 0; j < outputSize; j++) {
      let sum = biases[j];
      for (let i = 0; i < inputSize; i++) sum += weights[j*inputSize+i] * previous[i];
      output[j] = at === model.layers.length - 1 ? 1 / (1 + Math.exp(-Math.max(-30,Math.min(30,sum)))) : Math.tanh(sum);
    }
    layers.push(output);
  }
  return keep ? layers : layers.at(-1)[0];
}
