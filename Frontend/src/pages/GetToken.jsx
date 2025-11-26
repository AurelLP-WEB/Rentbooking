// GetToken.jsx
import React, { useEffect, useState } from 'react';
import { auth } from './firebase'; // importă auth din firebase.js

const GetToken = () => {
  const [token, setToken] = useState('');

  useEffect(() => {
    const fetchToken = async () => {
      if (auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        console.log('JWT token:', idToken);
        setToken(idToken);
      } else {
        console.log('Niciun utilizator logat!');
      }
    };

    fetchToken();
  }, []);

  return (
    <div style={{ padding: '20px' }}>
      <h2>JWT Token Firebase</h2>
      <textarea
        value={token}
        readOnly
        rows={10}
        cols={80}
        style={{ width: '100%' }}
      />
    </div>
  );
};

export default GetToken;



