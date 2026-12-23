
using System;


namespace jumptest
{
   
    public interface ITestResultStatusUserLogic : ITestResultStatusLogic
    {
        // User-defined methods
    }

    public class TestResultStatusUserLogic : TestResultStatusLogic, ITestResultStatusUserLogic
    {
        public TestResultStatusUserLogic()
        {
           
        }
        
    }
}

