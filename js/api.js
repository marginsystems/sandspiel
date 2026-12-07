const noopAuth = {
  currentUser: null,
  onAuthStateChanged: () => () => {},
  signOut: () => Promise.resolve(),
};
window.firebase = { auth: () => noopAuth };
const functions = { httpsCallable: () => () => Promise.resolve({ data: {} }) };
const storage = { ref: () => ({ child: () => ({ getDownloadURL: () => Promise.reject(new Error("offline")) }) }) };
export { functions, storage };
