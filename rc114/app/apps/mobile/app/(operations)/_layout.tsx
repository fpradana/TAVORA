import React from 'react';import {Guard} from '../../src/guard';export default function Layout(){return <Guard anyOf={['waiter', 'kitchen']}/>;}
