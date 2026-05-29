const SAVED_KEY = "saved_volunteer_items"

function getSavedItems() {
  return wx.getStorageSync(SAVED_KEY) || []
}

function isSaved(id) {
  return getSavedItems().some((item) => item.id === id)
}

function saveItem(item) {
  const items = getSavedItems()
  if (items.some((saved) => saved.id === item.id)) {
    return items
  }
  const next = items.concat({
    ...item,
    savedAt: Date.now()
  })
  wx.setStorageSync(SAVED_KEY, next)
  return next
}

function removeItem(id) {
  const next = getSavedItems().filter((item) => item.id !== id)
  wx.setStorageSync(SAVED_KEY, next)
  return next
}

module.exports = {
  getSavedItems,
  isSaved,
  saveItem,
  removeItem
}
