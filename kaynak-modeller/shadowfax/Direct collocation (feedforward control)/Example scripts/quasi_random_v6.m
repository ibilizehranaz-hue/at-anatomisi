function guess = quasi_random_v6(guess,nodes,vel_desired)  %externalise the setting of a random guess



time_end = 0.6;
    guess.setTime(linspace(0,time_end,nodes*2 +1));
    
    
    
    guess.setState('/jointset/groundPelvis/pelvis_tilt/value',deg2rad(2)*ones(1,nodes*2 +1))
    guess.setState('/jointset/groundPelvis/pelvis_tx/value',linspace(0,time_end*vel_desired,nodes*2 +1))
    guess.setState('/jointset/groundPelvis/pelvis_ty/value',1.13*ones(1,nodes*2 +1))

   
    guess.setState('/jointset/shoulder_r/shoulder_angle_r/value',linspace(deg2rad(-10),deg2rad(10),nodes*2 +1))
    guess.setState('/jointset/shoulder_l/shoulder_angle_l/value',linspace(deg2rad(10),deg2rad(-10),nodes*2 +1))

    guess.setState('/jointset/elbow_r/elbow_angle_r/value',0*ones(1,nodes*2 +1))
    guess.setState('/jointset/elbow_l/elbow_angle_l/value',0*ones(1,nodes*2 +1))


    guess.setState('/jointset/hip_r/hip_flexion_r/value',linspace(deg2rad(15),deg2rad(-10),nodes*2 +1))
    guess.setState('/jointset/hip_l/hip_flexion_l/value',linspace(deg2rad(-10),deg2rad(15),nodes*2 +1))
    
    guess.setState('/jointset/knee_r/knee_angle_r/value',-deg2rad(10)*ones(1,nodes*2 +1))
    guess.setState('/jointset/knee_l/knee_angle_l/value',-deg2rad(10)*ones(1,nodes*2 +1))
    
   
    guess.setState('/jointset/groundPelvis/pelvis_tx/speed',vel_desired*ones(1,nodes*2 +1))
    guess.write('quasi_random_guess_6.sto')
    
end