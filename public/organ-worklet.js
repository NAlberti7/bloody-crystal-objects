import { Organ } from './engine.js'

class PelagicProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super()
    this.organ = new Organ(options.processorOptions.module, sampleRate)
    this.port.onmessage = ({ data }) => this.organ.event(data)
  }
  process(inputs, outputs) {
    const [left, right] = outputs[0]
    if (left && right) this.organ.fill(left, right)
    return true
  }
}
registerProcessor('pelagic', PelagicProcessor)
