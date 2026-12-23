// Independent channels of continuous noise. State carries across render quanta.
class ColourNoise extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.kind = processorOptions.kind;
    this.state = [new Float64Array(7), new Float64Array(7)];
    this.active = true;
    this.port.onmessage = () => {
      this.active = false;
    };
  }
  process(_, outputs) {
    if (!this.active) return false;
    const channels = outputs[0];
    for (let c = 0; c < channels.length; c++) {
      const out = channels[c],
        b = this.state[c];
      for (let i = 0; i < out.length; i++) {
        const x = 2 * Math.random() - 1;
        if (this.kind === "Pink noise") {
          // Paul Kellet's refined pink-noise filter at 44.1 kHz.
          b[0] = 0.99886 * b[0] + x * 0.0555179;
          b[1] = 0.99332 * b[1] + x * 0.0750759;
          b[2] = 0.969 * b[2] + x * 0.153852;
          b[3] = 0.8665 * b[3] + x * 0.3104856;
          b[4] = 0.55 * b[4] + x * 0.5329522;
          b[5] = -0.7616 * b[5] - x * 0.016898;
          out[i] =
            0.035 *
            (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + x * 0.5362);
          b[6] = x * 0.115926;
        } else if (this.kind === "Brown noise") {
          b[0] = 0.995 * b[0] + 0.022 * x;
          out[i] = b[0];
        } else out[i] = x * (this.kind === "Green noise" ? 0.48 : 0.085);
      }
    }
    return true;
  }
}
registerProcessor("colour-noise", ColourNoise);
