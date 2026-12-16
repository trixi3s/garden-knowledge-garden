import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isPublicIPv4,resolvePublicAddress} from '../standalone/link-transport.mjs';
test('loopback, private, metadata and reserved network addresses are blocked',()=>{
 for(const address of ['127.0.0.1','10.1.2.3','172.16.0.1','172.31.255.254','192.168.2.1','169.254.169.254','0.0.0.0','100.64.0.1','224.0.0.1','198.18.0.1','203.0.113.1','::1','::ffff:127.0.0.1'])assert.equal(isPublicIPv4(address),false,address);
 for(const address of ['1.1.1.1','8.8.8.8','93.184.216.34'])assert.equal(isPublicIPv4(address),true,address);
});
test('a public-looking hostname resolving to private addresses is rejected',async()=>{
 await assert.rejects(()=>resolvePublicAddress('public.example',async()=>[{address:'127.0.0.1',family:4}]));
 await assert.rejects(()=>resolvePublicAddress('mixed.example',async()=>[{address:'8.8.8.8',family:4},{address:'10.0.0.2',family:4}]));
 assert.equal(await resolvePublicAddress('public.example',async()=>[{address:'93.184.216.34',family:4}]),'93.184.216.34');
});
