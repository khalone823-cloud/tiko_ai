/* 말뜻 모델 학습: 조각 임베딩(D) → 은닉(H, ReLU) → 갈래+기분. Adagrad */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define DIM 16384
#define D 32
#define H 64
static float E[DIM][D],GE[DIM][D],A[H][D],GA[H][D],BA[H],GB[H],O[64][H],GO[64][H],BO[64],GC[64];
static unsigned long long rs=88172645463325252ULL;static double rnd(){rs^=rs<<13;rs^=rs>>7;rs^=rs<<17;return (rs>>11)/9007199254740992.0;}
static float gs(){return sqrt(-2*log(rnd()+1e-12))*cos(6.2831853*rnd());}
int main(int c,char**v){int NA=atoi(v[1]),EP=atoi(v[2]),K=NA+3;FILE*f=fopen("/tmp/talk.bin","rb");fseek(f,0,2);long L=ftell(f);rewind(f);unsigned char*b=malloc(L);if(fread(b,1,L,f)!=L)return 1;fclose(f);long n=0;for(long p=0;p<L;n++)p+=4+2*(*(unsigned short*)(b+p));long*P=malloc(n*8);{long p=0;for(long i=0;i<n;i++){P[i]=p;p+=4+2*(*(unsigned short*)(b+p));}}
for(int i=0;i<DIM;i++)for(int k=0;k<D;k++)E[i][k]=gs()*.12;for(int i=0;i<H;i++)for(int k=0;k<D;k++)A[i][k]=gs()*.25;for(int i=0;i<K;i++)for(int k=0;k<H;k++)O[i][k]=gs()*.1;
#define UP(w,g,G,l){float q=(g);(G)+=q*q;(w)-=(l)*q/sqrtf((G)+1e-6f);}
double ls=0;long ht=0,T=n*EP,s=0;for(int e=0;e<EP;e++)for(long r=0;r<n;r++,s++){long i=rnd()*n;unsigned char*p=b+P[i];int m=*(unsigned short*)p,y=p[2],fe=p[3];unsigned short*X=(unsigned short*)(p+4);float iv=1/sqrtf(m),h0[D]={0},a[H],z[64],dz[64],dh[H]={0},dv[D]={0};
for(int j=0;j<m;j++)for(int k=0;k<D;k++)h0[k]+=E[X[j]][k];for(int k=0;k<D;k++)h0[k]*=iv;char on[H];for(int u=0;u<H;u++){float t=BA[u];for(int k=0;k<D;k++)t+=A[u][k]*h0[k];on[u]=t>0&&rnd()>.1;a[u]=on[u]?t:0;}
for(int o=0;o<K;o++){float t=BO[o];for(int u=0;u<H;u++)t+=O[o][u]*a[u];z[o]=t;}
for(int g=0;g<2;g++){int lo=g?NA:0,hi=g?K:NA;float mx=-1e9,q=0;int bi=lo;for(int o=lo;o<hi;o++)if(z[o]>mx){mx=z[o];bi=o;}for(int o=lo;o<hi;o++)q+=dz[o]=expf(z[o]-mx);for(int o=lo;o<hi;o++)dz[o]/=q;int yy=g?NA+fe:y;if(!g){ht+=bi==y;ls-=logf(dz[y]+1e-9);}float sm=.05/(hi-lo);for(int o=lo;o<hi;o++)dz[o]-=(o==yy?.95f:0)+sm;}
float lr=.05*(1-(double)s/T)+.002;for(int o=0;o<K;o++){for(int u=0;u<H;u++){dh[u]+=dz[o]*O[o][u];}}
for(int o=0;o<K;o++){for(int u=0;u<H;u++)if(on[u])UP(O[o][u],dz[o]*a[u]+1e-6f*O[o][u],GO[o][u],lr);UP(BO[o],dz[o],GC[o],lr);}
for(int u=0;u<H;u++)if(on[u]){for(int k=0;k<D;k++)dv[k]+=dh[u]*A[u][k];for(int k=0;k<D;k++)UP(A[u][k],dh[u]*h0[k]+1e-6f*A[u][k],GA[u][k],lr);UP(BA[u],dh[u],GB[u],lr);}
for(int k=0;k<D;k++)dv[k]*=iv;for(int j=0;j<m;j++)for(int k=0;k<D;k++)UP(E[X[j]][k],dv[k]+3e-6f*E[X[j]][k],GE[X[j]][k],lr);
if((s+1)%1000000==0){printf("%ld %.1f%% %.3f\n",s+1,ht/1e4,ls/1e6);fflush(stdout);ht=0;ls=0;}}
f=fopen("/tmp/talk.w","wb");fwrite(E,4,DIM*D,f);fwrite(A,4,H*D,f);fwrite(BA,4,H,f);for(int o=0;o<K;o++)fwrite(O[o],4,H,f);fwrite(BO,4,K,f);fclose(f);}
