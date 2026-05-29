const { deleteEntity, getEntity, getStorageInfo, readCollection, saveEntity } = require("../server/storageService")

const collection = `storage-smoke-${Date.now()}.json`

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

saveEntity(collection, "a", { value: 1 })
saveEntity(collection, "b", { value: 2 })
saveEntity(collection, "a", { value: 3 })

assert(getEntity(collection, "a").value === 3, "updated entity not readable")
assert(Object.keys(readCollection(collection)).length === 2, "collection size mismatch")

deleteEntity(collection, "b")

assert(!getEntity(collection, "b"), "deleted entity still readable")

console.log(JSON.stringify({
  storage: getStorageInfo(),
  ok: true
}, null, 2))
