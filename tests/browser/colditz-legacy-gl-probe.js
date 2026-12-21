// EXPERIMENT ONLY — never loaded by the CCG page or runtime host.
// Private experiment: translate legacy desktop packed RGBA4 uploads to the
// equivalent WebGL packed RGBA4 representation. No change to game bytes.
(() => {
  const RGBA = 0x1908, REV = 0x8365, RGBA4 = 0x8033;
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    const copy=C.prototype.copyTexImage2D;
    let once=false;
    C.prototype.copyTexImage2D=function(...args) {
      if(args.length === 8 && args[2] === RGBA &&
         this.getParameter(this.FRAMEBUFFER_BINDING) === null &&
         this.getContextAttributes()?.alpha === false) {
        args[2] = 0x1907; // An opaque default framebuffer has only RGB.
        if (!once) {once=true; console.log("CCG opaque framebuffer RGB compatibility conversion");}
      }
      return copy.apply(this,args);
    }
    for (const name of ["texImage2D", "texSubImage2D"]) {
      const original = C.prototype[name];
      let count = 0;
      C.prototype[name] = function (...args) {
        if (args.length === 9 && args[6] === RGBA && args[7] === REV &&
            (args[8] === null || args[8] instanceof Uint16Array)) {
          const input = args[8];
          if (input) {
            if (input.length > 16 * 1024 * 1024) return original.apply(this,args);
            const output = new Uint16Array(input.length);
            for (let i=0; i<input.length; i++) {
              const x=input[i];
              output[i]=((x & 15)<<12)|((x & 240)<<4)|((x & 3840)>>>4)|((x & 61440)>>>12);
            }
            args[8]=output;
          }
          args[7]=RGBA4;
          if (++count === 1) console.log("CCG RGBA4 compatibility conversion", name, args[3], args[4]);
        }
        return original.apply(this,args);
      };
    }
  }
})();
