import './App.css'
import AddPosition from '../AddPosition/AddPosition.tsx'
import GetPositions from '../GetPositions/GetPositions.js'
import { Toaster } from 'react-hot-toast';
import { toastOptions } from '../toastConfig';


function App() {

  return (
    <div>
      <AddPosition />
      <GetPositions />
      <Toaster
        position="top-right"
        {...(toastOptions ? { toastOptions } : {})}
      />
    </div>
  )
}

export default App
