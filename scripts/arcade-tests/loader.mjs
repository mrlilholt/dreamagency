const fake = new URL('./firebase.mjs', import.meta.url).href;
export async function resolve(specifier, context, nextResolve) {
  if (context.parentURL?.endsWith('/src/lib/arcadeService.js')) {
    if (specifier === 'firebase/firestore' || specifier === './firebase') return { url: fake, shortCircuit: true };
    if (specifier === './arcadePolicy') return nextResolve('./arcadePolicy.js', context);
  }
  return nextResolve(specifier, context);
}
