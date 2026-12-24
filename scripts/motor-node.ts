import { spawn } from 'node:child_process';
import { Motor, type Canal } from '../src/nucleo/motor';
import path from 'node:path';
export function motorNode(extra: string[] = []): Motor & { encerrar(): void } {
  let filho: ReturnType<typeof spawn> | null = null;
  const criar = (): Canal => {
    const f = spawn(process.execPath, [path.resolve('public/motor/stockfish-19-lite-single.js')], { stdio: ['pipe', 'pipe', 'ignore'] }); filho = f;
    let resto = ''; const env = (c: string) => { f.stdin!.write(c + '\n'); };
    return { enviar: (c) => { env(c); if (c === 'uci') extra.forEach(env); }, fechar: () => f.kill(),
      aoReceber: (cb) => f.stdout!.on('data', (d) => { resto += d; const p = resto.split('\n'); resto = p.pop()!; p.forEach((l) => cb(l.trim())); }) };
  };
  return Object.assign(new Motor(criar), { encerrar: () => filho?.kill() });
}
