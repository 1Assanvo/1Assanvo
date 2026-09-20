import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { Navbar, Footer } from './components/layout'
import Landing from './pages/Landing'
import Explore from './pages/Explore'
import Publication from './pages/Publication'
import Post from './pages/Post'
import Login from './pages/Login'
import Register from './pages/Register'
import CreatePublication from './pages/CreatePublication'
import Dashboard from './pages/Dashboard'

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/pub/:slug" element={<Publication />} />
          <Route path="/post/:id" element={<Post />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/create-publication" element={<CreatePublication />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
