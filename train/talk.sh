#!/bin/sh
# 말뜻 모델 다시 학습: 자료 만들기 → C로 학습 → server/talk.json
set -e; cd "$(dirname "$0")"
node talk.js ${1:-3000000}
gcc -O3 -march=native -ffast-math talk.c -o /tmp/talkc -lm
/tmp/talkc $(node -p "require('/tmp/talk.acts.json').length") ${2:-2}
node -e "
const fs=require('fs'),acts=require('/tmp/talk.acts.json'),K=acts.length+3,D=32,H=64,N=16384,b=fs.readFileSync('/tmp/talk.w'),w=new Float32Array(b.buffer,b.byteOffset,b.length/4);let p=0;const cut=n=>{const x=w.slice(p,p+n);p+=n;return x},q=x=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));return[m/127,Buffer.from(Int8Array.from(x,v=>Math.round(v/m*127)).buffer).toString('base64')]};
const [se,e]=q(cut(N*D)),[sa,a]=q(cut(H*D+H)),[so,o]=q(cut(K*H+K));fs.writeFileSync('../server/talk.json',JSON.stringify({acts,d:D,h:H,se,sa,so,e,a,o}));console.log('저장',fs.statSync('../server/talk.json').size)"
