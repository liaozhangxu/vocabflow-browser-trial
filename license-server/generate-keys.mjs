import {webcrypto} from 'node:crypto';
const {subtle}=webcrypto;
const pair=await subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
console.log('PRIVATE (secret only):',JSON.stringify(await subtle.exportKey('jwk',pair.privateKey)));
console.log('PUBLIC (license-config.js):',JSON.stringify(await subtle.exportKey('jwk',pair.publicKey)));
console.log('ADMIN TOKEN (secret only):',Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString('hex'));
